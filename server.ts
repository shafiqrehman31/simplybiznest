import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { generateProposalBookletPdf } from './server/booklet.ts';
import {
  COMPANY_PROFILE_PDF_FILENAME,
  diagnoseEmailConnectivity,
  getEmailConfigSummary,
  sendAdminLeadNotifications,
  sendCompanyProfileEmail,
  sendQuoteConfirmationEmail,
} from './server/email.ts';

const serverDir = path.dirname(fileURLToPath(import.meta.url));
for (const dir of Array.from(new Set([process.cwd(), serverDir]))) {
  for (const filename of ['.env', '.env.production', '.env.local']) {
    const envPath = path.resolve(dir, filename);
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath });
    }
  }
}

let cachedFirebaseApiKey = '';
function getFirebaseApiKey(): string {
  if (cachedFirebaseApiKey) return cachedFirebaseApiKey;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
    cachedFirebaseApiKey = parsed.apiKey || '';
  } catch {
    cachedFirebaseApiKey = '';
  }
  return cachedFirebaseApiKey;
}

async function verifyAdminBearerToken(req: Request): Promise<{ ok: boolean; email?: string; error?: string }> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { ok: false, error: 'Missing Authorization Bearer token.' };
  }
  const apiKey = getFirebaseApiKey();
  if (!apiKey) {
    return { ok: false, error: 'Firebase client config missing.' };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );
    const data = (await res.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
      error?: { message?: string };
    };
    const user = data.users?.[0];
    if (!res.ok || !user?.email || !user.emailVerified) {
      return { ok: false, error: data.error?.message || 'Invalid or unverified admin token.' };
    }
    if (user.email.toLowerCase() !== 'shafiq.rehman31@gmail.com') {
      return { ok: false, error: 'Signed-in account is not authorized as administrator.' };
    }
    return { ok: true, email: user.email };
  } catch {
    return { ok: false, error: 'Unable to verify admin session.' };
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const DEFAULT_CRM_WEBHOOK_URL = 'https://leadscrm-one.vercel.app/api/webhooks/leads';

interface LeadWebhookAttribution {
  landingUrl: string;
  referrer: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  gclid: string;
}

interface CrmWebhookPayload {
  contactName: string;
  companyName?: string;
  email: string;
  phone: string;
  notes?: string;
  topic?: string;
  trackingCode?: string;
  source?: string;
  attribution: LeadWebhookAttribution;
}

function clampWebhookString(val: unknown, max: number, fallback = ''): string {
  return typeof val === 'string' ? val.trim().slice(0, max) : fallback;
}

function extractAttribution(body: Record<string, unknown> | undefined): LeadWebhookAttribution {
  return {
    landingUrl: clampWebhookString(body?.landingUrl, 500),
    referrer: clampWebhookString(body?.referrer, 500, 'Direct'),
    utm_source: clampWebhookString(body?.utm_source, 200),
    utm_medium: clampWebhookString(body?.utm_medium, 200),
    utm_campaign: clampWebhookString(body?.utm_campaign, 200),
    gclid: clampWebhookString(body?.gclid, 200),
  };
}

function getValidatedCrmWebhookUrl(): string | null {
  const raw = process.env.CRM_WEBHOOK_URL?.trim() || DEFAULT_CRM_WEBHOOK_URL;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '::1' ||
      host.endsWith('.local') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

let warnedMissingCrmSecret = false;

async function forwardLeadToCrmWebhook(
  payload: CrmWebhookPayload
): Promise<{ sent: boolean; reason?: string; status?: number }> {
  const secret = process.env.CRM_WEBHOOK_SECRET?.trim() || '';
  if (!secret) {
    if (!warnedMissingCrmSecret) {
      warnedMissingCrmSecret = true;
      console.warn('CRM webhook skipped: CRM_WEBHOOK_SECRET is not configured in environment.');
    }
    return { sent: false, reason: 'missing_secret' };
  }

  const targetUrl = getValidatedCrmWebhookUrl();
  if (!targetUrl) {
    console.warn('CRM webhook skipped: CRM_WEBHOOK_URL is invalid or not an allowed HTTPS endpoint.');
    return { sent: false, reason: 'invalid_url' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CRM-Webhook-Secret': secret,
      },
      body: JSON.stringify({
        contactName: payload.contactName,
        companyName: payload.companyName || '',
        email: payload.email,
        phone: payload.phone,
        notes: payload.notes || '',
        topic: payload.topic || '',
        trackingCode: payload.trackingCode || '',
        source: payload.source || 'SimplyBizNest Website',
        landingUrl: payload.attribution.landingUrl,
        referrer: payload.attribution.referrer,
        utm_source: payload.attribution.utm_source,
        utm_medium: payload.attribution.utm_medium,
        utm_campaign: payload.attribution.utm_campaign,
        gclid: payload.attribution.gclid,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      console.warn(`CRM webhook returned HTTP ${response.status}`);
      return { sent: false, reason: `http_${response.status}`, status: response.status };
    }
    return { sent: true, status: response.status };
  } catch (error) {
    console.warn('CRM webhook request failed:', error instanceof Error ? error.message : 'network error');
    return { sent: false, reason: 'request_failed' };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. Downloadable Free UAE Business Starter Guide PDF (/booklet.pdf & /api/booklet.pdf)
  const handleBookletPdf = async (_req: Request, res: Response) => {
    try {
      const pdfBuffer = await generateProposalBookletPdf();

      res.status(200);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="simplybiznest-uae-starter-guide.pdf"'
      );
      res.setHeader('Content-Length', String(pdfBuffer.length));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.end(pdfBuffer);
    } catch (error) {
      console.error('PDF generation failed:', error);
      res.status(500).json({ error: 'Unable to generate PDF starter guide at this time.' });
    }
  };

  app.get('/booklet.pdf', handleBookletPdf);
  app.get('/api/booklet.pdf', handleBookletPdf);

  // 2. Server-Side Business Consultancy Chat (/api/chat)
  app.post('/api/chat', async (req: Request, res: Response) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1500) : '';
    if (!message) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }

    const whatsappDisplay = '+971 52 732 9994';
    const adviceFallbackReply = [
      'Happy to help explain your options in plain English.',
      '',
      'SimplyBizNest is a private business consultancy in Dubai. During a free 30-minute call, we walk through:',
      '1. Whether a Free Zone or Dubai Mainland structure fits where your customers are',
      '2. Which licence type and business activities match your plans',
      '3. A realistic setup cost assessment to plan for in your first year',
      '4. Corporate tax, VAT basics and the documents banks usually ask for',
      '',
      `Use Get Free Advice to leave your details, or chat with us on WhatsApp at ${whatsappDisplay}.`,
    ].join('\n');

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        reply: adviceFallbackReply,
        requestDetailsForm: true,
      });
      return;
    }

    const systemInstruction = `You are the plain-English UAE business consultancy helper for SimplyBizNest (simplybiznest.com).
Tone: Friendly, clear, step by step, no jargon, concise short paragraphs. No raw markdown asterisks or tables.
STRICT POLICY RULES (MUST FOLLOW):
- SimplyBizNest is a private business consultancy providing ADVICE ONLY. We are NOT a government office and do NOT issue licences, visas or official documents.
- NEVER offer to register a company, get a licence, apply, file, handle visas, Emirates ID, medical, biometrics, PRO, trade name reservation, VAT registration, corporate tax registration or TRN.
- NEVER state prices, package costs, AED/USD setup fees, government fee tables, or cost estimates.
- If asked what something will cost, say that during a free 30-minute consultation we provide a tailored setup cost assessment based on your structure and activity.
- If asked about banking, mention Wio Business, Mashreq NeoBiz and RAKBANK as general options, state that timelines and minimum balances vary by bank, list typical documents (passport, company documents, proof of address, recent personal bank statements, short note on the business and where clients are), and always make clear that final account approval always rests with the bank under its own checks.
- Contact details: WhatsApp ${whatsappDisplay}, email info@simplybiznest.com, office Regal Tower, 14th Floor, 1501, Al Mustaqbal Street, Business Bay, Dubai.
- Invite the user to book a free 30-minute consultation (Get Free Advice) or chat on WhatsApp.`;

    const rawHistory: unknown[] = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
    const conversationLines = rawHistory
      .filter(
        (m): m is { role: string; text: string } =>
          typeof m === 'object' && m !== null && 'role' in m && 'text' in m
      )
      .map(
        (m: { role: string; text: string }) =>
          `${m.role === 'user' ? 'Founder' : 'Advisor'}: ${String(m.text).slice(0, 800)}`
      );
    conversationLines.push(`Founder: ${message}`);

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: conversationLines.join('\n'),
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description:
                  'Friendly, plain-English UAE business consultancy advice with zero prices, zero visa/registration promises, and no jargon.',
              },
              requestDetailsForm: {
                type: Type.BOOLEAN,
                description: 'True when inviting the user to book a free 30-minute consultation.',
              },
            },
            required: ['reply'],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw) as {
        reply?: string;
        requestDetailsForm?: boolean;
      };

      const rawReply = (parsed.reply || '').trim();
      const leakedBanned =
        /\b(?:AED|USD|\$)\s*\d|\d[\d,]*\s*(?:AED|USD)\b|\b(?:TRN|we register|we file|guaranteed approval|48 hours|live tracking)\b/i.test(
          rawReply
        );
      res.json({
        reply: !rawReply || leakedBanned ? adviceFallbackReply : rawReply,
        requestDetailsForm: Boolean(leakedBanned || parsed.requestDetailsForm),
      });
    } catch (error) {
      console.error('Gemini API error:', error);
      res.json({
        reply: adviceFallbackReply,
        requestDetailsForm: true,
      });
    }
  });

  // 3. Pipedrive CRM Status & Sync Routes
  app.get('/api/pipedrive/status', (_req: Request, res: Response) => {
    const token = process.env.PIPEDRIVE_API_TOKEN?.trim() || '';
    const domain = process.env.PIPEDRIVE_COMPANY_DOMAIN?.trim() || '';
    const configured = Boolean(token && domain && /^[a-zA-Z0-9-]+$/.test(domain));
    res.json({
      configured,
      domain: configured ? domain : null,
    });
  });

  app.post('/api/pipedrive/sync', async (req: Request, res: Response) => {
    const token = process.env.PIPEDRIVE_API_TOKEN?.trim() || '';
    const domain = process.env.PIPEDRIVE_COMPANY_DOMAIN?.trim() || '';

    const trackingCode = typeof req.body?.trackingCode === 'string' ? req.body.trackingCode.trim() : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 40) : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 160) : '';
    const jurisdiction = req.body?.jurisdiction === 'Mainland' ? 'Mainland' : 'Free Zone';
    const activity = typeof req.body?.activity === 'string' ? req.body.activity.trim().slice(0, 140) : '';
    const visaCount = Number(req.body?.visaCount ?? 0);
    const estimatedAed = Number(req.body?.estimatedAed ?? 0);

    if (!/^SBN-[A-Z0-9]{6,10}$/.test(trackingCode) || !fullName) {
      res.status(400).json({ error: 'Valid trackingCode and fullName are required.' });
      return;
    }

    if (!token || !domain || !/^[a-zA-Z0-9-]+$/.test(domain)) {
      res.json({
        status: 'pending_config',
        dealId: '',
        message: 'Pipedrive credentials not configured; lead staged as pending_config.',
      });
      return;
    }

    try {
      const baseUrl = `https://${domain}.pipedrive.com/api/v1`;

      // Create Person
      const personRes = await fetch(`${baseUrl}/persons?api_token=${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fullName,
          email: email ? [{ value: email, primary: true, label: 'work' }] : undefined,
          phone: phone ? [{ value: phone, primary: true, label: 'mobile' }] : undefined,
        }),
      });
      const personJson = (await personRes.json()) as { success?: boolean; data?: { id?: number } };
      const personId = personJson?.data?.id;

      // Create Deal
      const dealRes = await fetch(`${baseUrl}/deals?api_token=${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${trackingCode} — ${fullName} (${jurisdiction}, ${visaCount} Visas)`,
          value: estimatedAed,
          currency: 'AED',
          person_id: personId,
        }),
      });
      const dealJson = (await dealRes.json()) as { success?: boolean; data?: { id?: number }; error?: string };

      if (!dealRes.ok || !dealJson.success || !dealJson.data?.id) {
        res.status(502).json({
          status: 'error',
          dealId: '',
          message: dealJson.error || 'Pipedrive deal creation failed.',
        });
        return;
      }

      const dealId = String(dealJson.data.id);

      // Attach activity note
      await fetch(`${baseUrl}/notes?api_token=${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deal_id: dealJson.data.id,
          content: `simplybiznest.com Quote ${trackingCode} | Jurisdiction: ${jurisdiction} | Activity: ${activity} | Visas: ${visaCount} | Estimate: AED ${estimatedAed}`,
        }),
      }).catch(() => {});

      res.json({
        status: 'synced',
        dealId,
      });
    } catch (error) {
      console.error('Pipedrive sync error:', error);
      res.status(502).json({
        status: 'error',
        dealId: '',
        message: error instanceof Error ? error.message : 'Pipedrive sync request failed.',
      });
    }
  });

  // 4. Send Branded Quote Confirmation Email (/api/send-quote-email)
  app.post('/api/send-quote-email', async (req: Request, res: Response) => {
    const trackingCode =
      typeof req.body?.trackingCode === 'string' ? req.body.trackingCode.trim().toUpperCase() : '';
    const fullName =
      typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 160) : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 40) : '';
    const setupLabel =
      typeof req.body?.setupLabel === 'string'
        ? req.body.setupLabel.trim().slice(0, 140)
        : 'UAE Company Formation';
    const jurisdiction = req.body?.jurisdiction === 'Mainland' ? 'Mainland' : 'Free Zone';
    const activity =
      typeof req.body?.activity === 'string'
        ? req.body.activity.trim().slice(0, 140)
        : 'Management & Strategy Consultancy';
    const visaCount = Math.max(0, Math.min(10, Math.round(Number(req.body?.visaCount ?? 0))));
    const estimatedAed = Math.max(1000, Math.min(500000, Number(req.body?.estimatedAed ?? 0)));
    const estimatedUsd = Math.max(250, Math.min(200000, Number(req.body?.estimatedUsd ?? 0)));
    const year2RenewalAed = Number(req.body?.year2RenewalAed ?? 0) || undefined;
    const zeroVisaPriceAed = Number(req.body?.zeroVisaPriceAed)
      ? Math.max(1000, Math.min(500000, Number(req.body.zeroVisaPriceAed)))
      : 5999;
    const oneVisaPriceAed = Number(req.body?.oneVisaPriceAed)
      ? Math.max(1000, Math.min(500000, Number(req.body.oneVisaPriceAed)))
      : 10500;
    const mainlandPriceAed = Number(req.body?.mainlandPriceAed)
      ? Math.max(1000, Math.min(500000, Number(req.body.mainlandPriceAed)))
      : 10999;
    const appUrl = typeof req.body?.appUrl === 'string' ? req.body.appUrl.trim() : undefined;
    const source =
      typeof req.body?.source === 'string' ? req.body.source.trim().slice(0, 80) : undefined;

    if (!/^SBN-[A-Z0-9]{6,10}$/.test(trackingCode) || !fullName) {
      res.status(400).json({ error: 'Valid trackingCode and fullName are required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      res.status(400).json({ error: 'Valid email address is required.' });
      return;
    }

    const topic = clampWebhookString(req.body?.topic, 120) || setupLabel;
    const notes = clampWebhookString(req.body?.notes, 1200) || activity;
    const attribution = extractAttribution(req.body as Record<string, unknown> | undefined);

    const crmPromise = forwardLeadToCrmWebhook({
      contactName: fullName,
      email,
      phone,
      notes,
      topic,
      trackingCode,
      source: source || 'SimplyBizNest Contact Form',
      attribution,
    });

    try {
      const [result, crmResult] = await Promise.all([
        sendQuoteConfirmationEmail({
          trackingCode,
          fullName,
          email,
          phone,
          setupLabel,
          jurisdiction,
          activity,
          visaCount,
          estimatedAed,
          estimatedUsd,
          year2RenewalAed,
          zeroVisaPriceAed,
          oneVisaPriceAed,
          mainlandPriceAed,
          appUrl,
          source,
        }),
        crmPromise,
      ]);
      res.json({
        ...result,
        crmWebhookSent: crmResult.sent,
      });
    } catch (error) {
      console.error('Quote email delivery error:', error);
      res.status(200).json({
        delivered: false,
        mode: 'error',
        trackingCode,
        attachmentFilename: COMPANY_PROFILE_PDF_FILENAME,
        error: error instanceof Error ? error.message : 'Unable to send confirmation email.',
      });
    }
  });

  // 4b. Send Simply Biz Company Profile PDF & Lead Alert (/api/send-company-profile)
  app.post('/api/send-company-profile', async (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 160) : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 40) : '';
    const zeroVisaPriceAed = Number(req.body?.zeroVisaPriceAed)
      ? Math.max(1000, Math.min(500000, Number(req.body.zeroVisaPriceAed)))
      : 5999;
    const oneVisaPriceAed = Number(req.body?.oneVisaPriceAed)
      ? Math.max(1000, Math.min(500000, Number(req.body.oneVisaPriceAed)))
      : 10500;
    const mainlandPriceAed = Number(req.body?.mainlandPriceAed)
      ? Math.max(1000, Math.min(500000, Number(req.body.mainlandPriceAed)))
      : 10999;
    const appUrl = typeof req.body?.appUrl === 'string' ? req.body.appUrl.trim() : undefined;
    const source =
      typeof req.body?.source === 'string' ? req.body.source.trim().slice(0, 80) : undefined;

    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    const validPhone = phone.replace(/[^0-9]/g, '').length >= 6;
    if (!validEmail && !validPhone) {
      res.status(400).json({ error: 'Valid email address or phone number is required.' });
      return;
    }

    const attribution = extractAttribution(req.body as Record<string, unknown> | undefined);
    const crmPromise = forwardLeadToCrmWebhook({
      contactName: 'Company Profile Lead',
      email: validEmail ? email : '',
      phone: validPhone ? phone : '',
      notes: 'Requested Simply Biz Company Profile PDF',
      topic: 'Company Profile Request',
      source: source || 'SimplyBizNest Website',
      attribution,
    });

    try {
      const [result, crmResult] = await Promise.all([
        sendCompanyProfileEmail({
          email: validEmail ? email : undefined,
          phone: validPhone ? phone : undefined,
          zeroVisaPriceAed,
          oneVisaPriceAed,
          mainlandPriceAed,
          appUrl,
          source,
        }),
        crmPromise,
      ]);
      res.json({
        ...result,
        crmWebhookSent: crmResult.sent,
      });
    } catch (error) {
      console.error('Company profile email delivery error:', error);
      res.status(200).json({
        delivered: false,
        mode: 'error',
        attachmentFilename: COMPANY_PROFILE_PDF_FILENAME,
        error: error instanceof Error ? error.message : 'Unable to send company profile email.',
      });
    }
  });

  // 4c. Notify Simply Biz Team Leads When User Skips Client Email (/api/notify-lead)
  app.post('/api/notify-lead', async (req: Request, res: Response) => {
    const trackingCode =
      typeof req.body?.trackingCode === 'string'
        ? req.body.trackingCode.trim().toUpperCase()
        : 'SBN-LEAD';
    const fullName =
      typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : 'Prospect';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 160) : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 40) : '';
    const topic =
      typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 120) : '';
    const message =
      typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 800) : '';
    const setupLabel =
      typeof req.body?.setupLabel === 'string'
        ? req.body.setupLabel.trim().slice(0, 140)
        : topic || 'Free 30-Minute Consultation';
    const jurisdiction = req.body?.jurisdiction === 'Mainland' ? 'Mainland' : 'Free Zone';
    const activity =
      typeof req.body?.activity === 'string'
        ? req.body.activity.trim().slice(0, 140)
        : message
          ? message.slice(0, 140)
          : topic || 'Business Consultancy Enquiry';
    const visaCount = Math.max(0, Math.min(10, Math.round(Number(req.body?.visaCount ?? 0))));
    const estimatedAed = Number(req.body?.estimatedAed ?? 0) || undefined;
    const estimatedUsd = Number(req.body?.estimatedUsd ?? 0) || undefined;
    const source =
      typeof req.body?.source === 'string' ? req.body.source.trim().slice(0, 80) : undefined;
    const appUrl = typeof req.body?.appUrl === 'string' ? req.body.appUrl.trim() : undefined;

    const attribution = extractAttribution(req.body as Record<string, unknown> | undefined);
    const crmPromise = forwardLeadToCrmWebhook({
      contactName: fullName,
      email,
      phone,
      notes: message || activity,
      topic: topic || setupLabel,
      trackingCode,
      source: source || 'SimplyBizNest Website',
      attribution,
    });

    try {
      const [result, crmResult] = await Promise.all([
        sendAdminLeadNotifications({
          trackingCode,
          fullName,
          email,
          phone,
          setupLabel,
          jurisdiction,
          activity,
          visaCount,
          estimatedAed,
          estimatedUsd,
          source,
          appUrl,
        }),
        crmPromise,
      ]);
      res.json({
        delivered: result.adminNotified.length > 0,
        crmWebhookSent: crmResult.sent,
        ...result,
      });
    } catch (error) {
      res.status(200).json({
        delivered: false,
        adminNotified: [],
        error: error instanceof Error ? error.message : 'Unable to send lead alert.',
      });
    }
  });

  // 5. Admin Email Status, Diagnostics & Test Sender Routes (Protected by Firebase Admin Token)
  app.get('/api/admin/email-status', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(401).json({ error: authCheck.error });
      return;
    }
    res.json(getEmailConfigSummary());
  });

  app.post('/api/admin/email-diagnose', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(401).json({ error: authCheck.error });
      return;
    }
    try {
      const probes = await diagnoseEmailConnectivity();
      res.json({ config: getEmailConfigSummary(), probes });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Connectivity check failed.',
      });
    }
  });

  app.post('/api/admin/test-email', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      res.status(401).json({ error: authCheck.error });
      return;
    }

    const toEmail = typeof req.body?.toEmail === 'string' ? req.body.toEmail.trim().slice(0, 160) : '';
    const fullName =
      typeof req.body?.fullName === 'string' && req.body.fullName.trim()
        ? req.body.fullName.trim().slice(0, 120)
        : 'Test Applicant';
    const rawCode =
      typeof req.body?.trackingCode === 'string'
        ? req.body.trackingCode.trim().toUpperCase()
        : 'SBN-TEST01';
    const trackingCode = /^SBN-[A-Z0-9]{6,10}$/.test(rawCode) ? rawCode : 'SBN-TEST01';
    const appUrl = typeof req.body?.appUrl === 'string' ? req.body.appUrl.trim() : undefined;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(toEmail)) {
      res.status(400).json({ error: 'Enter a valid recipient email address.' });
      return;
    }

    try {
      const result = await sendQuoteConfirmationEmail({
        trackingCode,
        fullName,
        email: toEmail,
        phone: '+971 52 732 9994',
        setupLabel: 'Freezone (1-Visa Resident) — Admin Test',
        jurisdiction: 'Free Zone',
        activity: 'Management & Strategy Consultancy',
        visaCount: 1,
        estimatedAed: 10500,
        estimatedUsd: 2859,
        year2RenewalAed: 9900,
        appUrl,
        source: 'Admin Test Sender',
      });
      res.json(result);
    } catch (error) {
      console.error('Admin test email error:', error);
      res.status(200).json({
        delivered: false,
        mode: 'error',
        trackingCode,
        attachmentFilename: COMPANY_PROFILE_PDF_FILENAME,
        error: error instanceof Error ? error.message : 'Test email delivery failed.',
      });
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const summary = getEmailConfigSummary();
    res.json({
      ok: true,
      emailConfigured: summary.configured,
      emailMode: summary.mode,
      crmWebhookConfigured: Boolean(process.env.CRM_WEBHOOK_SECRET?.trim()),
    });
  });

  // 6. Vite Dev Middleware vs. Production Static Serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const rawPort = process.env.PORT?.trim();
  const port: number | string = rawPort
    ? /^\d+$/.test(rawPort)
      ? Number(rawPort)
      : rawPort
    : 3000;

  const onListen = () => {
    const emailSummary = getEmailConfigSummary();
    const emailMode = emailSummary.configured
      ? `${emailSummary.mode.toUpperCase()} (${emailSummary.host}:${emailSummary.port} · from ${emailSummary.from})`
      : 'Preview only (configure simply-biz.com relay, Resend, or SMTP)';
    console.log(`simplybiznest.com server running on port ${port} | Email: ${emailMode}`);
  };

  if (typeof port === 'number') {
    app.listen(port, '0.0.0.0', onListen);
  } else {
    app.listen(port, onListen);
  }
}

startServer();
