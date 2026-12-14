import fs from 'fs';
import net from 'net';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateProposalBookletPdf } from './booklet.ts';

const __emailDir = path.dirname(fileURLToPath(import.meta.url));

function resolveFirstExistingAssetPath(relPaths: string[]): { absPath: string; relPath: string } {
  for (const relPath of relPaths) {
    const candidates = [
      path.resolve(process.cwd(), 'public', relPath),
      path.resolve(process.cwd(), 'dist', relPath),
      path.resolve(__emailDir, '..', 'public', relPath),
      path.resolve(__emailDir, '..', 'dist', relPath),
      path.resolve(__emailDir, '..', '..', 'public', relPath),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return { absPath: candidate, relPath };
      }
    }
  }
  const fallbackRel = relPaths[0];
  return {
    absPath: path.resolve(process.cwd(), 'public', fallbackRel),
    relPath: fallbackRel,
  };
}

export const COMPANY_PROFILE_PDF_FILENAME = 'Simply-Biz-Company-Profile.pdf';
export const COMPANY_PROFILE_PDF_REL_PATHS = [
  'assets/aistudio/Simply-Biz-Company-Profile.pdf',
  'assets/aistudio/Siimply_Biz_Company_Profile__1__5083de67_5083de67.pdf',
];
export const SIMPLYBIZ_LOGO_REL_PATHS = [
  'assets/aistudio/website-logo.png',
  'assets/aistudio/Simply-Biz-Logo-png_ca8d7e32.png',
];
export const COMPANY_PROFILE_PDF_REL_PATH = COMPANY_PROFILE_PDF_REL_PATHS[0];
export const SIMPLYBIZ_LOGO_REL_PATH = SIMPLYBIZ_LOGO_REL_PATHS[0];
export const COMPANY_PROFILE_PDF_PATH = resolveFirstExistingAssetPath(
  COMPANY_PROFILE_PDF_REL_PATHS
).absPath;
export const SIMPLYBIZ_LOGO_PATH = resolveFirstExistingAssetPath(
  SIMPLYBIZ_LOGO_REL_PATHS
).absPath;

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
  const resolved = resolveFirstExistingAssetPath(COMPANY_PROFILE_PDF_REL_PATHS);
  if (fs.existsSync(resolved.absPath)) {
    return fs.promises.readFile(resolved.absPath);
  }
  return generateProposalBookletPdf({
    zeroVisaPriceAed: fallbackPrices?.zeroVisaPriceAed || 5999,
    oneVisaPriceAed: fallbackPrices?.oneVisaPriceAed || 10500,
    mainlandPriceAed: fallbackPrices?.mainlandPriceAed || 10999,
  });
}

function detectImageMimeType(buf: Buffer): { mime: string; ext: string } {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return { mime: 'image/png', ext: 'png' };
}

function getSimplyBizLogoAsset(): {
  buffer: Buffer;
  relPath: string;
  mime: string;
  filename: string;
  displayWidth: number;
  displayHeight: number;
} | null {
  const resolved = resolveFirstExistingAssetPath(SIMPLYBIZ_LOGO_REL_PATHS);
  if (!fs.existsSync(resolved.absPath)) return null;
  try {
    const buffer = fs.readFileSync(resolved.absPath);
    const { mime, ext } = detectImageMimeType(buffer);
    let displayWidth = 176;
    let displayHeight = 52;

    // Read PNG IHDR intrinsic dimensions so square vs horizontal logos never distort
    if (
      mime === 'image/png' &&
      buffer.length >= 24 &&
      buffer.subarray(12, 16).toString('ascii') === 'IHDR'
    ) {
      const natW = buffer.readUInt32BE(16);
      const natH = buffer.readUInt32BE(20);
      if (natW > 0 && natH > 0) {
        const ratio = natW / natH;
        if (ratio <= 1.35) {
          displayHeight = 92;
          displayWidth = Math.round(92 * ratio);
        } else {
          displayHeight = 48;
          displayWidth = Math.min(220, Math.max(100, Math.round(48 * ratio)));
        }
      }
    }

    return {
      buffer,
      relPath: resolved.relPath,
      mime,
      filename: `simply-biz-logo.${ext}`,
      displayWidth,
      displayHeight,
    };
  } catch {
    return null;
  }
}

function getPublicLogoUrl(baseUrl: string): string {
  const resolved = resolveFirstExistingAssetPath(SIMPLYBIZ_LOGO_REL_PATHS);
  return `${baseUrl}/${resolved.relPath}`;
}

function shouldUseInlineCidLogo(): boolean {
  const cfg = getEmailConfigSummary();
  return cfg.mode !== 'relay' && Boolean(getSimplyBizLogoAsset());
}

function getSmtpLogoAttachments(): Array<{
  filename: string;
  content: Buffer;
  contentType: string;
  cid: string;
  contentDisposition: 'inline';
}> {
  const logo = getSimplyBizLogoAsset();
  if (!logo) return [];
  return [
    {
      filename: logo.filename,
      content: logo.buffer,
      contentType: logo.mime,
      cid: 'simplybiz-logo',
      contentDisposition: 'inline',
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
  const logoAsset = getSimplyBizLogoAsset();
  const logoW = logoAsset?.displayWidth ?? 176;
  const logoH = logoAsset?.displayHeight ?? 52;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(opts.title)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F1F5F9;font-family:Arial,Helvetica,sans-serif;color:#1E293B;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F1F5F9;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:1px solid #DCE3F0;border-radius:12px;overflow:hidden;">
            <!-- Crisp White Header with Prominent Simply Biz Logo -->
            <tr>
              <td style="background-color:#FFFFFF;padding:12px 28px;border-bottom:4px solid ${SIMPLYBIZ_ORANGE};">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td align="left" valign="middle" style="padding:0;">
                      <a href="${SIMPLYBIZ_ORIGIN}" style="text-decoration:none;border:0;display:inline-block;">
                        <img src="${opts.logoSrc}" alt="Simply Biz" width="${logoW}" height="${logoH}" style="display:block;width:${logoW}px;height:${logoH}px;border:0;" />
                      </a>
                    </td>
                    <td align="right" valign="middle">
                      <span style="display:inline-block;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${SIMPLYBIZ_ORANGE};">${escapeHtml(opts.headerRightTag)}</span><br />
                      <span style="display:inline-block;margin-top:3px;font-family:Consolas,'Courier New',monospace;font-size:13px;font-weight:700;color:${SIMPLYBIZ_NAVY};">${escapeHtml(opts.headerRightRef)}</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Clean, High-Contrast Welcome Section (No Dark Background) -->
            <tr>
              <td style="background-color:#FFFFFF;padding:24px 28px 20px 28px;border-bottom:1px solid #E2E8F0;">
                <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${SIMPLYBIZ_ORANGE};">
                  ${escapeHtml(opts.eyebrow)}
                </p>
                <h1 style="margin:0;font-size:24px;line-height:1.25;font-weight:800;color:${SIMPLYBIZ_NAVY};">
                  ${escapeHtml(opts.heroTitle)}
                </h1>
                <div style="width:64px;height:3px;background-color:${SIMPLYBIZ_ORANGE};margin:12px 0 14px 0;"></div>
                <p style="margin:0;font-size:15px;line-height:1.65;color:#1E293B;">
                  ${opts.heroLeadHtml}
                </p>
                ${opts.heroCalloutHtml || ''}
              </td>
            </tr>

            <!-- Compact Main Body -->
            <tr>
              <td style="padding:22px 28px 24px 28px;background-color:#FFFFFF;">
                ${opts.bodyHtml}
              </td>
            </tr>

            <!-- Signature Simply Biz #F85507 Orange CTA Band -->
            <tr>
              <td style="background-color:${SIMPLYBIZ_ORANGE};padding:16px 28px;color:#FFFFFF;">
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

            <!-- Compact Deep Navy #000b4d Footer -->
            <tr>
              <td style="background-color:${SIMPLYBIZ_NAVY_DEEP};padding:20px 28px;color:#CBD5E1;">
                <p style="margin:0 0 8px 0;font-size:13px;font-weight:700;color:#FFFFFF;">
                  Simply Biz — UAE Business Setup &amp; Corporate Services
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:12px;line-height:1.55;color:#E2E8F0;">
                  <tr>
                    <td style="padding:2px 0;width:88px;color:${SIMPLYBIZ_ORANGE};font-weight:700;">Telephone:</td>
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
  const logoSrc = useCidLogos ? 'cid:simplybiz-logo' : getPublicLogoUrl(baseUrl);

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

  const mailEnv = resolveMailEnv();
  const senderEmail = mailEnv.replyTo || SIMPLYBIZ_DEFAULT_EMAIL;
  const safeSenderEmail = escapeHtml(senderEmail);

  const subject = sanitizeHeaderValue(
    `Thank You from Simply Biz — Inquiry ${payload.trackingCode} & Company Profile`
  );

  const heroCalloutHtml = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;background-color:#F8FAFC;border:1px solid #DCE3F0;border-left:4px solid ${SIMPLYBIZ_ORANGE};border-radius:6px;">
      <tr>
        <td style="padding:12px 16px;">
          <span style="display:block;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#475569;font-weight:700;">Reference ID</span>
          <span style="display:block;margin-top:2px;font-family:Consolas,'Courier New',monospace;font-size:18px;font-weight:800;color:${SIMPLYBIZ_NAVY};letter-spacing:0.04em;">${safeTracking}</span>
        </td>
        <td align="right" valign="middle" style="padding:12px 16px;">
          <span style="display:inline-block;background-color:${SIMPLYBIZ_ORANGE};color:#FFFFFF;font-size:11px;font-weight:700;padding:7px 12px;border-radius:4px;white-space:nowrap;">
            Company Profile PDF Attached
          </span>
        </td>
      </tr>
    </table>`;

  const bodyHtml = `
    <h2 style="margin:0 0 12px 0;font-size:15px;font-weight:800;color:${SIMPLYBIZ_NAVY};text-transform:uppercase;letter-spacing:0.04em;">
      Your Submitted Query
    </h2>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #DCE3F0;border-radius:8px;border-collapse:collapse;">
      <tr style="background-color:#F8FAFC;">
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;width:40%;">Name</td>
        <td style="padding:10px 14px;font-size:13px;font-weight:700;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safeName}</td>
      </tr>
      <tr>
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Email</td>
        <td style="padding:10px 14px;font-size:13px;font-weight:600;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safeEmail}</td>
      </tr>
      <tr style="background-color:#F8FAFC;">
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Phone / WhatsApp</td>
        <td style="padding:10px 14px;font-size:13px;font-family:Consolas,'Courier New',monospace;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safePhone}</td>
      </tr>
      <tr>
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Setup Package</td>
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
        <td style="padding:10px 14px;font-size:13px;color:#475569;">Estimated Total</td>
        <td style="padding:10px 14px;font-size:14px;font-family:Consolas,'Courier New',monospace;font-weight:700;color:${SIMPLYBIZ_NAVY};">${safeAed} <span style="font-weight:400;color:#475569;">(${safeUsd})</span></td>
      </tr>
    </table>

    <div style="margin-top:16px;padding:12px 16px;background-color:#FFF7ED;border-left:4px solid ${SIMPLYBIZ_ORANGE};border-radius:6px;">
      <p style="margin:0;font-size:13px;line-height:1.5;color:#1E293B;">
        <strong style="color:${SIMPLYBIZ_NAVY};">Attached PDF:</strong> <strong>${COMPANY_PROFILE_PDF_FILENAME}</strong> — includes our UAE setup overview and direct corporate advisory contact details.
      </p>
    </div>

    <p style="margin:16px 0 0 0;font-size:12px;line-height:1.6;color:#475569;">
      Need to update anything? Simply reply to <a href="mailto:${safeSenderEmail}" style="color:${SIMPLYBIZ_ORANGE};text-decoration:none;font-weight:700;">${safeSenderEmail}</a> or reach us on WhatsApp below.
    </p>`;

  const html = renderSimplyBizEmailShell({
    title: subject,
    headerRightTag: 'SIMPLY-BIZ.COM',
    headerRightRef: payload.trackingCode,
    logoSrc,
    eyebrow: 'Simply Biz · UAE Business Setup Advisory',
    heroTitle: `Thank You, ${payload.fullName}!`,
    heroLeadHtml: `We have received your UAE business setup inquiry. Our advisory team at <a href="${SIMPLYBIZ_ORIGIN}" style="color:${SIMPLYBIZ_ORANGE};text-decoration:none;font-weight:700;">www.simply-biz.com</a> will reach out shortly, and our official Company Profile PDF is attached.`,
    heroCalloutHtml,
    bodyHtml,
    ctaBannerText: 'Speak with a Simply Biz advisor directly on WhatsApp.',
    ctaBannerHref: `https://wa.me/${SIMPLYBIZ_PHONE_DIGITS}?text=${encodeURIComponent(
      `Hello Simply Biz Team, my Reference ID is ${payload.trackingCode} (${payload.setupLabel}).`
    )}`,
    senderEmail,
  });

  const text = [
    `Simply Biz (${SIMPLYBIZ_WEBSITE_DISPLAY}) — Thank You for Your Inquiry`,
    ``,
    `Reference ID: ${payload.trackingCode}`,
    `Name: ${payload.fullName}`,
    `Email: ${payload.email}`,
    `Phone / WhatsApp: ${payload.phone}`,
    `Setup Package: ${payload.setupLabel}`,
    `Jurisdiction & Visas: ${payload.jurisdiction} (${visaText})`,
    `Business Activity: ${payload.activity}`,
    `Estimated Total: AED ${payload.estimatedAed.toLocaleString()} ($${payload.estimatedUsd.toLocaleString()} USD)`,
    ``,
    `Attached: ${COMPANY_PROFILE_PDF_FILENAME}`,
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
  const logoSrc = useCidLogos ? 'cid:simplybiz-logo' : getPublicLogoUrl(baseUrl);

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
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;background-color:#F8FAFC;border:1px solid #DCE3F0;border-left:4px solid ${SIMPLYBIZ_ORANGE};border-radius:6px;">
      <tr>
        <td style="padding:12px 16px;">
          <span style="display:block;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#475569;font-weight:700;">Lead Reference · Source: ${safeSource}</span>
          <span style="display:block;margin-top:2px;font-family:Consolas,'Courier New',monospace;font-size:19px;font-weight:800;color:${SIMPLYBIZ_NAVY};">${safeTracking}</span>
        </td>
        <td align="right" valign="middle" style="padding:12px 16px;">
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
      contentDisposition?: 'inline' | 'attachment';
    }> = opts.html.includes('cid:simplybiz-logo') ? [...getSmtpLogoAttachments()] : [];

    if (opts.pdfBuffer) {
      attachments.push({
        filename: COMPANY_PROFILE_PDF_FILENAME,
        content: opts.pdfBuffer,
        contentType: 'application/pdf',
        contentDisposition: 'attachment',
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

      const resendAttachments: Array<Record<string, unknown>> = [];
      if (opts.html.includes('cid:simplybiz-logo')) {
        const logoAsset = getSimplyBizLogoAsset();
        if (logoAsset) {
          resendAttachments.push({
            filename: logoAsset.filename,
            content: logoAsset.buffer.toString('base64'),
            content_type: logoAsset.mime,
            content_id: 'simplybiz-logo',
          });
        }
      }

      if (opts.pdfBuffer) {
        resendAttachments.push({
          filename: COMPANY_PROFILE_PDF_FILENAME,
          content: opts.pdfBuffer.toString('base64'),
          content_type: 'application/pdf',
        });
      }

      if (resendAttachments.length > 0) {
        resendPayload.attachments = resendAttachments;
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

  const useCidLogos = shouldUseInlineCidLogo();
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
  const useCidLogos = shouldUseInlineCidLogo();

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
  const useCidLogos = shouldUseInlineCidLogo();

  const baseUrl = resolvePublicBaseUrl(opts.appUrl);
  const logoSrc = useCidLogos ? 'cid:simplybiz-logo' : getPublicLogoUrl(baseUrl);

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
