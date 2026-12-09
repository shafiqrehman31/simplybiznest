import fs from 'fs';
import net from 'net';
import nodemailer from 'nodemailer';
import path from 'path';
import { generateProposalBookletPdf } from './booklet.ts';

export const COMPANY_PROFILE_PDF_FILENAME = 'SimplyBizNest-Company-Profile.pdf';

export const SIMPLYBIZ_ORIGIN = 'https://simply-biz.com';
export const SIMPLYBIZ_DEFAULT_EMAIL = 'info@simply-biz.com';
export const SIMPLYBIZ_DEFAULT_FROM = 'SimplyBiz <info@simply-biz.com>';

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
}

export interface QuoteEmailResult {
  delivered: boolean;
  mode: 'relay' | 'smtp' | 'resend' | 'preview';
  trackingCode: string;
  subject: string;
  messageId?: string;
  attachmentFilename: string;
  message: string;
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

function resolvePublicBaseUrl(appUrl?: string): string {
  const candidate = stripWrappingQuotes(appUrl) || stripWrappingQuotes(process.env.APP_URL) || 'https://simplybiznest.com';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // ignore malformed URL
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
        ? `SimplyBiz <${smtpUser}>`
        : SIMPLYBIZ_DEFAULT_FROM;

  const rawReplyTo = stripWrappingQuotes(process.env.EMAIL_REPLY_TO);
  const replyTo =
    rawReplyTo && !isDisabledSimplyBizNestValue(rawReplyTo)
      ? rawReplyTo
      : extractEmailAddress(smtpFrom);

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
    };
  }

  if (resendKey) {
    return {
      configured: true,
      mode: 'resend',
      host: 'api.resend.com',
      port: 443,
      secure: true,
      from: smtpFrom,
      replyTo,
      hasUser: true,
      hasPass: true,
      missingKeys: [],
      legacySenderDisabled,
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

export function buildQuoteEmailTemplate(
  payload: QuoteEmailPayload,
  useCidLogos: boolean
): { subject: string; html: string; text: string } {
  const baseUrl = resolvePublicBaseUrl(payload.appUrl);
  const trackerUrl = `${baseUrl}/#tracker`;

  const headerLogoSrc = useCidLogos
    ? 'cid:sbn-header-logo'
    : `${baseUrl}/assets/aistudio/Simply-Biz-Nest-Logo_466db8b5.png`;
  const footerLogoSrc = useCidLogos
    ? 'cid:sbn-footer-logo'
    : `${baseUrl}/assets/aistudio/Simply-Biz-Nest-Logo-white_388cc198.png`;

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
  const safeSenderEmail = escapeHtml(mailEnv.replyTo || SIMPLYBIZ_DEFAULT_EMAIL);

  const subject = sanitizeHeaderValue(
    `Welcome from SimplyBiz — Quote & Tracking ID ${payload.trackingCode} (${payload.setupLabel})`
  );

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F8FAFC;font-family:Roboto,Arial,Helvetica,sans-serif;color:#1E293B;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8FAFC;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="640" cellspacing="0" cellpadding="0" style="max-width:640px;width:100%;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
            <!-- Header with Website Logo -->
            <tr>
              <td style="background-color:#FFFFFF;padding:24px 32px;border-bottom:3px solid #1F65ED;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td align="left" valign="middle">
                      <img src="${headerLogoSrc}" alt="SimplyBiz" height="54" style="display:block;height:54px;width:auto;border:0;" />
                    </td>
                    <td align="right" valign="middle">
                      <span style="display:inline-block;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#1F65ED;">WELCOME DESK · SIMPLY-BIZ.COM</span><br />
                      <span style="font-family:'JetBrains Mono',Consolas,monospace;font-size:13px;font-weight:700;color:#0C1A38;">${safeTracking}</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Navy Hero & Tracking ID Callout -->
            <tr>
              <td style="background-color:#0C1A38;padding:30px 32px;color:#FFFFFF;">
                <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#93C5FD;">
                  Welcome from simply-biz.com · Application Registered
                </p>
                <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;font-weight:900;color:#FFFFFF;">
                  Welcome! Your UAE Company Setup Cost Breakdown
                </h1>
                <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#CBD5E1;">
                  Dear ${safeName}, thank you for submitting your UAE company formation request on simplybiznest.com. This official welcome email is sent from <a href="${SIMPLYBIZ_ORIGIN}" style="color:#93C5FD;text-decoration:none;font-weight:700;">https://simply-biz.com</a> with your live tracking ID and itemized setup estimate.
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#13264F;border:1px solid #1F65ED;border-radius:8px;">
                  <tr>
                    <td style="padding:16px 20px;">
                      <span style="display:block;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#93C5FD;font-weight:700;">Live Tracking Reference ID</span>
                      <span style="display:block;margin-top:4px;font-family:'JetBrains Mono',Consolas,monospace;font-size:24px;font-weight:700;color:#FFFFFF;letter-spacing:0.04em;">${safeTracking}</span>
                      <span style="display:block;margin-top:6px;font-size:12px;color:#CBD5E1;">Current Milestone: <strong style="color:#FFFFFF;">01 · Form Submitted</strong></span>
                    </td>
                    <td align="right" valign="middle" style="padding:16px 20px;">
                      <a href="${escapeHtml(trackerUrl)}" style="display:inline-block;background-color:#1F65ED;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;padding:11px 18px;border-radius:6px;">
                        Track Progress Live
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Itemized Request Details -->
            <tr>
              <td style="padding:28px 32px;">
                <h2 style="margin:0 0 14px 0;font-size:16px;font-weight:700;color:#0C1A38;">
                  Submitted Formation Specification
                </h2>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-radius:8px;border-collapse:collapse;">
                  <tr style="background-color:#F8FAFC;">
                    <td style="padding:11px 16px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;width:42%;">Applicant Name</td>
                    <td style="padding:11px 16px;font-size:13px;font-weight:700;color:#0C1A38;border-bottom:1px solid #E2E8F0;">${safeName}</td>
                  </tr>
                  <tr>
                    <td style="padding:11px 16px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Email Address</td>
                    <td style="padding:11px 16px;font-size:13px;font-weight:600;color:#0C1A38;border-bottom:1px solid #E2E8F0;">${safeEmail}</td>
                  </tr>
                  <tr style="background-color:#F8FAFC;">
                    <td style="padding:11px 16px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">WhatsApp Contact</td>
                    <td style="padding:11px 16px;font-size:13px;font-family:'JetBrains Mono',Consolas,monospace;color:#0C1A38;border-bottom:1px solid #E2E8F0;">${safePhone}</td>
                  </tr>
                  <tr>
                    <td style="padding:11px 16px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Selected Setup Package</td>
                    <td style="padding:11px 16px;font-size:13px;font-weight:700;color:#1F65ED;border-bottom:1px solid #E2E8F0;">${safeSetup}</td>
                  </tr>
                  <tr style="background-color:#F8FAFC;">
                    <td style="padding:11px 16px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Jurisdiction &amp; Visas</td>
                    <td style="padding:11px 16px;font-size:13px;color:#0C1A38;border-bottom:1px solid #E2E8F0;">${safeJurisdiction} · ${escapeHtml(visaText)}</td>
                  </tr>
                  <tr>
                    <td style="padding:11px 16px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Primary Activity</td>
                    <td style="padding:11px 16px;font-size:13px;color:#0C1A38;border-bottom:1px solid #E2E8F0;">${safeActivity}</td>
                  </tr>
                  <tr style="background-color:#F8FAFC;">
                    <td style="padding:11px 16px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Estimated Year 1 Total</td>
                    <td style="padding:11px 16px;font-size:14px;font-family:'JetBrains Mono',Consolas,monospace;font-weight:700;color:#0C1A38;border-bottom:1px solid #E2E8F0;">${safeAed} <span style="font-weight:400;color:#475569;">(${safeUsd})</span></td>
                  </tr>
                  <tr>
                    <td style="padding:11px 16px;font-size:13px;color:#475569;">Year 2 Renewal Cap</td>
                    <td style="padding:11px 16px;font-size:13px;font-family:'JetBrains Mono',Consolas,monospace;font-weight:600;color:#0C1A38;">${escapeHtml(safeRenewal)}</td>
                  </tr>
                </table>

                <!-- Attached Company Profile PDF Callout -->
                <div style="margin-top:22px;padding:16px 20px;background-color:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;">
                  <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#0C1A38;">Attached: SimplyBizNest Company Profile &amp; 2026 UAE Guide (PDF)</p>
                  <p style="margin:0;font-size:13px;line-height:1.55;color:#1E293B;">
                    We have attached <strong>${COMPANY_PROFILE_PDF_FILENAME}</strong> to this email containing our full corporate profile, itemized Free Zone vs. Dubai Mainland fee schedules, visa breakdown, and UAE banking KYC checklist.
                  </p>
                </div>

                <!-- Next Steps -->
                <div style="margin-top:16px;padding:18px 20px;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
                  <p style="margin:0 0 8px 0;font-size:13px;font-weight:700;color:#0C1A38;">Next Steps on Your Application</p>
                  <p style="margin:0;font-size:13px;line-height:1.6;color:#475569;">
                    1. <strong>Form Submitted (Completed):</strong> Your details and Tracking ID (${safeTracking}) are active in our desk.<br />
                    2. <strong>Quote Locked:</strong> A senior formation specialist verifies authority availability and locks your official fee sheet.<br />
                    3. <strong>Passport KYC &amp; 48h E-License:</strong> Once approved, trade name filing, digital license issuance, and banking KYC prep begin.
                  </p>
                </div>

                <p style="margin:20px 0 0 0;font-size:12px;line-height:1.6;color:#475569;">
                  Need to adjust visa counts or business activities? Reply directly to <a href="mailto:${safeSenderEmail}" style="color:#1F65ED;text-decoration:none;font-weight:600;">${safeSenderEmail}</a> with reference <strong>${safeTracking}</strong>.
                </p>
              </td>
            </tr>

            <!-- Dark Navy Footer with White Website Logo -->
            <tr>
              <td style="background-color:#0C1A38;padding:28px 32px;color:#CBD5E1;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td align="left" valign="top">
                      <img src="${footerLogoSrc}" alt="SimplyBiz" height="60" style="display:block;height:60px;width:auto;border:0;margin-bottom:14px;" />
                      <p style="margin:0 0 8px 0;font-size:13px;font-weight:700;color:#FFFFFF;">
                        simply-biz.com — UAE Company Formation &amp; Corporate Banking Desk
                      </p>
                      <p style="margin:0 0 12px 0;font-size:12px;line-height:1.6;color:#CBD5E1;">
                        Welcome Desk: <a href="mailto:${safeSenderEmail}" style="color:#93C5FD;text-decoration:none;">${safeSenderEmail}</a> &nbsp;|&nbsp; Web: <a href="${SIMPLYBIZ_ORIGIN}" style="color:#93C5FD;text-decoration:none;">${SIMPLYBIZ_ORIGIN}</a>
                      </p>
                      <p style="margin:0;font-size:11px;line-height:1.5;color:#94A3B8;">
                        Regulatory Notice: Trade licenses and residency visas are issued solely by competent UAE authorities. Corporate bank account approval remains subject to independent bank KYC/AML compliance under CBUAE regulations.
                      </p>
                      <p style="margin:12px 0 0 0;font-size:11px;color:#94A3B8;">
                        &copy; ${new Date().getFullYear()} simply-biz.com. All rights reserved.
                      </p>
                    </td>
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

  const text = [
    `simply-biz.com — Welcome & UAE Company Setup Cost Breakdown`,
    ``,
    `Tracking ID: ${payload.trackingCode}`,
    `Current Milestone: 01 - Form Submitted`,
    ``,
    `Applicant: ${payload.fullName}`,
    `Email: ${payload.email}`,
    `WhatsApp: ${payload.phone}`,
    `Package: ${payload.setupLabel}`,
    `Jurisdiction & Visas: ${payload.jurisdiction} (${visaText})`,
    `Activity: ${payload.activity}`,
    `Estimated Year 1 Total: AED ${payload.estimatedAed.toLocaleString()} ($${payload.estimatedUsd.toLocaleString()} USD)`,
    `Year 2 Renewal Cap: ${payload.year2RenewalAed ? `AED ${payload.year2RenewalAed.toLocaleString()} / yr` : 'Disclosed prior to authority filing'}`,
    ``,
    `Attached: ${COMPANY_PROFILE_PDF_FILENAME} (Company Profile & 2026 UAE Setup Guide)`,
    ``,
    `Track your progress live: ${trackerUrl}`,
    `Sent from ${SIMPLYBIZ_ORIGIN} | Support: ${mailEnv.replyTo || SIMPLYBIZ_DEFAULT_EMAIL}`,
  ].join('\n');

  return { subject, html, text };
}

function getLogoAttachments(): Array<{ filename: string; path: string; cid: string }> {
  const attachments: Array<{ filename: string; path: string; cid: string }> = [];
  const headerLogoPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/Simply-Biz-Nest-Logo_466db8b5.png'
  );
  const footerLogoPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/Simply-Biz-Nest-Logo-white_388cc198.png'
  );

  if (fs.existsSync(headerLogoPath)) {
    attachments.push({
      filename: 'simplybiznest-logo.png',
      path: headerLogoPath,
      cid: 'sbn-header-logo',
    });
  }
  if (fs.existsSync(footerLogoPath)) {
    attachments.push({
      filename: 'simplybiznest-logo-white.png',
      path: footerLogoPath,
      cid: 'sbn-footer-logo',
    });
  }
  return attachments;
}

async function dispatchEmailWithPdf(opts: {
  toEmail: string;
  subject: string;
  html: string;
  text: string;
  trackingCode: string;
  pdfBuffer: Buffer;
  successPreviewLabel: string;
}): Promise<QuoteEmailResult> {
  const {
    mailRelayUrl,
    mailRelaySecret,
    resendKey,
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

  // Option 0: HTTPS Mail Relay hosted on https://simply-biz.com
  if (mailRelayUrl) {
    const relayHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (mailRelaySecret) {
      relayHeaders.Authorization = `Bearer ${mailRelaySecret}`;
    }

    const relayRes = await fetch(mailRelayUrl, {
      method: 'POST',
      headers: relayHeaders,
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        from: sanitizeHeaderValue(smtpFrom),
        fromEmail: extractEmailAddress(smtpFrom),
        replyTo: sanitizeHeaderValue(replyTo),
        toEmail: sanitizeHeaderValue(opts.toEmail),
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
        trackingCode: opts.trackingCode,
        sourceSite: 'https://simplybiznest.com',
        senderSite: SIMPLYBIZ_ORIGIN,
        attachment: {
          filename: COMPANY_PROFILE_PDF_FILENAME,
          contentBase64: opts.pdfBuffer.toString('base64'),
          contentType: 'application/pdf',
        },
      }),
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
      message: `${opts.successPreviewLabel} with ${COMPANY_PROFILE_PDF_FILENAME} sent from ${SIMPLYBIZ_ORIGIN} to ${opts.toEmail}.`,
    };
  }

  // Option 1: HTTPS Email Delivery via Resend (sending from @simply-biz.com)
  if (resendKey) {
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: sanitizeHeaderValue(smtpFrom),
        to: [sanitizeHeaderValue(opts.toEmail)],
        reply_to: sanitizeHeaderValue(replyTo),
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
        attachments: [
          {
            filename: COMPANY_PROFILE_PDF_FILENAME,
            content: opts.pdfBuffer.toString('base64'),
            content_type: 'application/pdf',
          },
        ],
      }),
    });
    const resendJson = (await resendRes.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };
    if (!resendRes.ok) {
      throw new Error(resendJson.message || `Resend email API failed (HTTP ${resendRes.status})`);
    }
    return {
      delivered: true,
      mode: 'resend',
      trackingCode: opts.trackingCode,
      subject: opts.subject,
      messageId: resendJson.id,
      attachmentFilename: COMPANY_PROFILE_PDF_FILENAME,
      message: `${opts.successPreviewLabel} with ${COMPANY_PROFILE_PDF_FILENAME} sent from ${SIMPLYBIZ_ORIGIN} to ${opts.toEmail}.`,
    };
  }

  const hasSmtp = Boolean(smtpUrl || (smtpHost && smtpUser && smtpPass));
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
      message: `Tracking ID saved. ${legacyNote}Configure https://simply-biz.com email delivery (MAIL_RELAY_URL, RESEND_API_KEY with simply-biz.com, or SMTP_HOST=mail.simply-biz.com + SMTP_USER=info@simply-biz.com + SMTP_PASS)${missingDesc} in Secrets / .env to send ${COMPANY_PROFILE_PDF_FILENAME} live.`,
    };
  }

  const attachments = [
    ...getLogoAttachments(),
    {
      filename: COMPANY_PROFILE_PDF_FILENAME,
      content: opts.pdfBuffer,
      contentType: 'application/pdf',
    },
  ];
  const mailOptions = {
    from: sanitizeHeaderValue(smtpFrom),
    to: sanitizeHeaderValue(opts.toEmail),
    replyTo: sanitizeHeaderValue(replyTo),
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
          connectionTimeout: 4000,
          greetingTimeout: 4000,
          socketTimeout: 6000,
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
      }, 9000)
    );
    return Promise.race([sendPromise, timeoutPromise]);
  };

  if (!smtpUrl) {
    const primaryProbe = await probeTcp(smtpHost, smtpPort, 2500);
    if (!primaryProbe.reachable) {
      const isSimplyBizHost =
        smtpHost.toLowerCase() === 'mail.simply-biz.com' ||
        smtpHost.toLowerCase() === 'simply-biz.com';

      if (isSimplyBizHost) {
        const [sb587, godaddy465] = await Promise.all([
          probeTcp('mail.simply-biz.com', 587, 2500),
          probeTcp('smtpout.secureserver.net', 465, 2500),
        ]);

        const fallbackAttempts: Array<{ host: string; port: number; secure: boolean; label: string }> = [];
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
              message: `${opts.successPreviewLabel} with ${COMPANY_PROFILE_PDF_FILENAME} sent from ${SIMPLYBIZ_ORIGIN} to ${opts.toEmail} via ${attempt.label}.`,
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
      message: `${opts.successPreviewLabel} with ${COMPANY_PROFILE_PDF_FILENAME} sent from ${SIMPLYBIZ_ORIGIN} to ${opts.toEmail}.`,
    };
  } catch (primaryErr) {
    const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
    throw new Error(`SMTP (${smtpHost}:${smtpPort}) failed: ${primaryMsg}`);
  }
}

export async function sendQuoteConfirmationEmail(
  payload: QuoteEmailPayload
): Promise<QuoteEmailResult> {
  const cfg = getEmailConfigSummary();
  const useCidLogos = cfg.mode === 'smtp';

  const { subject, html, text } = buildQuoteEmailTemplate(payload, useCidLogos);
  const pdfBuffer = await generateProposalBookletPdf({
    zeroVisaPriceAed: payload.zeroVisaPriceAed || 5999,
    oneVisaPriceAed: payload.oneVisaPriceAed || 10500,
    mainlandPriceAed: payload.mainlandPriceAed || 10999,
  });

  return dispatchEmailWithPdf({
    toEmail: payload.email,
    subject,
    html,
    text,
    trackingCode: payload.trackingCode,
    pdfBuffer,
    successPreviewLabel: `Welcome email (Tracking ID ${payload.trackingCode})`,
  });
}

export async function sendCompanyProfileEmail(opts: {
  email: string;
  zeroVisaPriceAed?: number;
  oneVisaPriceAed?: number;
  mainlandPriceAed?: number;
  appUrl?: string;
}): Promise<QuoteEmailResult> {
  const cfg = getEmailConfigSummary();
  const useCidLogos = cfg.mode === 'smtp';

  const baseUrl = resolvePublicBaseUrl(opts.appUrl);
  const headerLogoSrc = useCidLogos
    ? 'cid:sbn-header-logo'
    : `${baseUrl}/assets/aistudio/Simply-Biz-Nest-Logo_466db8b5.png`;
  const footerLogoSrc = useCidLogos
    ? 'cid:sbn-footer-logo'
    : `${baseUrl}/assets/aistudio/Simply-Biz-Nest-Logo-white_388cc198.png`;

  const mailEnv = resolveMailEnv();
  const safeReplyEmail = escapeHtml(mailEnv.replyTo || SIMPLYBIZ_DEFAULT_EMAIL);

  const zeroVisa = opts.zeroVisaPriceAed || 5999;
  const oneVisa = opts.oneVisaPriceAed || 10500;
  const mainland = opts.mainlandPriceAed || 10999;

  const subject = sanitizeHeaderValue(
    'Welcome from SimplyBiz — Company Profile & 2026 UAE Setup Guide (PDF Attached)'
  );

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F8FAFC;font-family:Roboto,Arial,Helvetica,sans-serif;color:#1E293B;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8FAFC;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="640" cellspacing="0" cellpadding="0" style="max-width:640px;width:100%;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background-color:#FFFFFF;padding:24px 32px;border-bottom:3px solid #1F65ED;">
                <img src="${headerLogoSrc}" alt="SimplyBiz" height="54" style="display:block;height:54px;width:auto;border:0;" />
              </td>
            </tr>
            <tr>
              <td style="background-color:#0C1A38;padding:30px 32px;color:#FFFFFF;">
                <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#93C5FD;">
                  Welcome from simply-biz.com · 2026 UAE Guide
                </p>
                <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;font-weight:900;color:#FFFFFF;">
                  Your Company Profile PDF is Attached
                </h1>
                <p style="margin:0;font-size:14px;line-height:1.6;color:#CBD5E1;">
                  Thank you for requesting our 2026 UAE Company Formation Guide on simplybiznest.com. Sent from <a href="${SIMPLYBIZ_ORIGIN}" style="color:#93C5FD;text-decoration:none;font-weight:700;">https://simply-biz.com</a>, with <strong>${COMPANY_PROFILE_PDF_FILENAME}</strong> attached.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px;font-size:13px;line-height:1.6;color:#1E293B;">
                <p style="margin:0 0 12px 0;font-weight:700;color:#0C1A38;">2026 Formation Entry Rates:</p>
                <ul style="margin:0 0 18px 18px;padding:0;color:#475569;">
                  <li><strong>Zero-Visa Free Zone:</strong> AED ${zeroVisa.toLocaleString()}</li>
                  <li><strong>1-Visa Resident Free Zone:</strong> AED ${oneVisa.toLocaleString()}</li>
                  <li><strong>Dubai Mainland DET LLC:</strong> AED ${mainland.toLocaleString()}</li>
                </ul>
                <p style="margin:0;">
                  Ready for a custom quote? Visit <a href="${escapeHtml(baseUrl)}" style="color:#1F65ED;font-weight:700;text-decoration:none;">simplybiznest.com</a> or reply to <a href="mailto:${safeReplyEmail}" style="color:#1F65ED;font-weight:700;text-decoration:none;">${safeReplyEmail}</a>.
                </p>
              </td>
            </tr>
            <tr>
              <td style="background-color:#0C1A38;padding:24px 32px;color:#CBD5E1;font-size:12px;">
                <img src="${footerLogoSrc}" alt="SimplyBiz" height="52" style="display:block;height:52px;width:auto;border:0;margin-bottom:10px;" />
                <p style="margin:0;color:#FFFFFF;font-weight:700;">simply-biz.com — UAE Company Formation &amp; Corporate Banking Desk</p>
                <p style="margin:4px 0 0 0;color:#94A3B8;">${safeReplyEmail} · ${SIMPLYBIZ_ORIGIN}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `simply-biz.com — Welcome & 2026 UAE Business Setup Guide`,
    ``,
    `Attached: ${COMPANY_PROFILE_PDF_FILENAME}`,
    `- Zero-Visa Free Zone: AED ${zeroVisa.toLocaleString()}`,
    `- 1-Visa Resident Free Zone: AED ${oneVisa.toLocaleString()}`,
    `- Dubai Mainland DET LLC: AED ${mainland.toLocaleString()}`,
    ``,
    `Sent from ${SIMPLYBIZ_ORIGIN} | Quote Portal: ${baseUrl} | Reply: ${mailEnv.replyTo || SIMPLYBIZ_DEFAULT_EMAIL}`,
  ].join('\n');

  const pdfBuffer = await generateProposalBookletPdf({
    zeroVisaPriceAed: zeroVisa,
    oneVisaPriceAed: oneVisa,
    mainlandPriceAed: mainland,
  });

  return dispatchEmailWithPdf({
    toEmail: opts.email,
    subject,
    html,
    text,
    trackingCode: 'PROFILE-PDF',
    pdfBuffer,
    successPreviewLabel: 'Company Profile email',
  });
}
