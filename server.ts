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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. Downloadable 10-Page Proposal Booklet PDF (/booklet.pdf & /api/booklet.pdf)
  const handleBookletPdf = async (req: Request, res: Response) => {
    try {
      const zeroVisa = Number(req.query.zeroVisa) || 5999;
      const oneVisa = Number(req.query.oneVisa) || 10500;
      const mainland = Number(req.query.mainland) || 10999;

      const pdfBuffer = await generateProposalBookletPdf({
        zeroVisaPriceAed: zeroVisa,
        oneVisaPriceAed: oneVisa,
        mainlandPriceAed: mainland,
      });

      res.status(200);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="simplybiznest-booklet.pdf"');
      res.setHeader('Content-Length', String(pdfBuffer.length));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.end(pdfBuffer);
    } catch (error) {
      console.error('PDF generation failed:', error);
      res.status(500).json({ error: 'Unable to generate PDF booklet at this time.' });
    }
  };

  app.get('/booklet.pdf', handleBookletPdf);
  app.get('/api/booklet.pdf', handleBookletPdf);

  // 2. Server-Side WhatsApp Formation Chatbot (/api/chat)
  app.post('/api/chat', async (req: Request, res: Response) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1500) : '';
    if (!message) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }

    const whatsappDisplay = '+971 52 732 9994';
    const inferredJurisdiction = /\bmainland\b|\bdet\b|\bded\b|\bllc\b/i.test(message)
      ? 'Mainland'
      : 'Free Zone';
    const visaMatch = message.match(/\b(\d{1,2})\s*visas?\b/i);
    const inferredVisas = visaMatch
      ? Math.max(0, Math.min(10, Number(visaMatch[1]) || 1))
      : /\bzero[\s-]?visa\b|\bno\s*visa\b|\b0\s*visa\b/i.test(message)
        ? 0
        : 1;
    const inferredActivity = /\be[\s-]?commerce\b|\bretail\b|\bshop\b/i.test(message)
      ? 'E-Commerce & Digital Retail'
      : /\bsaas\b|\bsoftware\b|\bit\b|\btech\b|\bapp\b/i.test(message)
        ? 'Software Engineering & SaaS'
        : /\bmarketing\b|\bmedia\b|\bdesign\b/i.test(message)
          ? 'Marketing, Media & Design Studio'
          : /\btrading\b|\bimport\b|\bexport\b/i.test(message)
            ? 'General Trading & Import/Export'
            : /\bholding\b|\bspv\b|\binvest/i.test(message)
              ? 'Holding & Investment SPV'
              : /\bfintech\b|\bweb3\b|\bcrypto\b/i.test(message)
                ? 'Fintech & Web3 Advisory'
                : 'Management & Strategy Consultancy';

    const priceIntakeReply = [
      'We prepare tailored UAE company formation quotes based on your exact license, visa, and office structure.',
      '',
      'To send your personalized setup breakdown, please share these details:',
      '1. Full Name',
      '2. Email Address',
      '3. Phone / WhatsApp Number',
      '4. Number of Visas Required',
      '5. Your Business Type / Activity',
      '6. Office Preference (Free Zone or Mainland)',
      '',
      `Use the quick form below or message our advisory desk directly on WhatsApp at ${whatsappDisplay}.`,
    ].join('\n');

    const isPricingQuery =
      /\b(price|prices|pricing|cost|costs|fee|fees|quote|quotation|how much|package|packages|aed|usd|budget|rate|rates|charge|charges|renewal|cheap|cheapest|expensive)\b/i.test(
        message
      );

    if (isPricingQuery) {
      res.json({
        reply: priceIntakeReply,
        requestDetailsForm: true,
        suggestedQuote: {
          jurisdiction: inferredJurisdiction,
          activity: inferredActivity,
          visaCount: inferredVisas,
        },
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        reply: [
          'Thank you for reaching out to SimplyBizNest UAE Corporate Advisory.',
          '',
          'Share a few quick details below so our specialist can prepare your setup plan:',
          '1. Full Name & Email Address',
          '2. Phone / WhatsApp Number',
          '3. Number of Visas Required',
          '4. Business Type / Activity',
          '5. Free Zone or Mainland Office Preference',
          '',
          `You can also chat live with our senior team on WhatsApp at ${whatsappDisplay}.`,
        ].join('\n'),
        requestDetailsForm: true,
        suggestedQuote: {
          jurisdiction: inferredJurisdiction,
          activity: inferredActivity,
          visaCount: inferredVisas,
        },
      });
      return;
    }

    const systemInstruction = `You are the official UAE Corporate Formation Assistant for SimplyBizNest (simplybiznest.com).
Tone: Warm, executive, clear, concise, and well-structured using short paragraphs and numbered points when helpful (no raw markdown asterisks or tables).
STRICT NO-PRICING RULE:
- NEVER state, estimate, or reveal any prices, AED/USD figures, government fees, service fees, or renewal costs in your replies.
- Whenever a user asks about pricing, costs, fees, quotes, packages, or how much setup costs, politely ask them to share these 6 details so an advisor can prepare a tailored proposal:
  1. Full Name
  2. Email Address
  3. Phone / WhatsApp Number
  4. Number of Visas Required
  5. Business Type / Activity
  6. Preferred Office Jurisdiction (Free Zone or Mainland)
  And set requestDetailsForm=true.
Advisory Coverage:
- Explain UAE Free Zone vs. Dubai Mainland DET differences clearly (ownership, UAE onshore trading, office/flexi-desk requirements, visa eligibility).
- Banking KYC guidance: Wio Business, Mashreq NeoBiz, RAKBANK. Always state honestly that final corporate bank account approval rests with the regulated UAE bank.
Official Contact Policy:
- Direct WhatsApp desk: ${whatsappDisplay}
- Email desk: info@simply-biz.com
- NEVER invent any other phone number or street address.
When the user mentions setting up a company, business activity, visas, or Free Zone/Mainland, set requestDetailsForm=true and include suggestedQuote.`;

    const rawHistory: unknown[] = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
    const conversationLines = rawHistory
      .filter(
        (m): m is { role: string; text: string } =>
          typeof m === 'object' && m !== null && 'role' in m && 'text' in m
      )
      .map(
        (m: { role: string; text: string }) =>
          `${m.role === 'user' ? 'Client' : 'Advisor'}: ${String(m.text).slice(0, 800)}`
      );
    conversationLines.push(`Client: ${message}`);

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
                  'Well-structured, helpful response answering the UAE formation or banking question without any prices or AED/USD numbers.',
              },
              requestDetailsForm: {
                type: Type.BOOLEAN,
                description:
                  'True when asking the user for their 6 setup details (name, email, phone, visas, business type, Free Zone/Mainland) or when they inquire about setup/quotes.',
              },
              includeSuggestedQuote: {
                type: Type.BOOLEAN,
                description: 'True when the user is asking about setting up a company or a quote.',
              },
              jurisdiction: {
                type: Type.STRING,
                description: 'Either "Free Zone" or "Mainland".',
              },
              activity: {
                type: Type.STRING,
                description:
                  'One of: Management & Strategy Consultancy, E-Commerce & Digital Retail, Software Engineering & SaaS, Marketing, Media & Design Studio, General Trading & Import/Export, Holding & Investment SPV, Fintech & Web3 Advisory.',
              },
              visaCount: {
                type: Type.INTEGER,
                description: 'Recommended integer visa count between 0 and 10.',
              },
            },
            required: ['reply', 'includeSuggestedQuote'],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw) as {
        reply?: string;
        requestDetailsForm?: boolean;
        includeSuggestedQuote?: boolean;
        jurisdiction?: string;
        activity?: string;
        visaCount?: number;
      };

      const rawReply = (parsed.reply || '').trim();
      const leakedPrice = /\b(?:AED|USD|\$)\s*\d|\d[\d,]*\s*(?:AED|USD)\b/i.test(rawReply);
      const finalReply = !rawReply || leakedPrice ? priceIntakeReply : rawReply;
      const shouldShowForm = Boolean(
        leakedPrice || parsed.requestDetailsForm || parsed.includeSuggestedQuote
      );

      res.json({
        reply: finalReply,
        requestDetailsForm: shouldShowForm,
        suggestedQuote: shouldShowForm
          ? {
              jurisdiction: parsed.jurisdiction === 'Mainland' ? 'Mainland' : inferredJurisdiction,
              activity: parsed.activity || inferredActivity,
              visaCount: Math.max(
                0,
                Math.min(10, Number(parsed.visaCount ?? inferredVisas) || 0)
              ),
            }
          : undefined,
      });
    } catch (error) {
      console.error('Gemini API error:', error);
      res.json({
        reply: priceIntakeReply,
        requestDetailsForm: true,
        suggestedQuote: {
          jurisdiction: inferredJurisdiction,
          activity: inferredActivity,
          visaCount: inferredVisas,
        },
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

    try {
      const result = await sendQuoteConfirmationEmail({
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
      });
      res.json(result);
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

    try {
      const result = await sendCompanyProfileEmail({
        email: validEmail ? email : undefined,
        phone: validPhone ? phone : undefined,
        zeroVisaPriceAed,
        oneVisaPriceAed,
        mainlandPriceAed,
        appUrl,
        source,
      });
      res.json(result);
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
    const estimatedAed = Number(req.body?.estimatedAed ?? 0) || undefined;
    const estimatedUsd = Number(req.body?.estimatedUsd ?? 0) || undefined;
    const source =
      typeof req.body?.source === 'string' ? req.body.source.trim().slice(0, 80) : undefined;
    const appUrl = typeof req.body?.appUrl === 'string' ? req.body.appUrl.trim() : undefined;

    try {
      const result = await sendAdminLeadNotifications({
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
      });
      res.json({
        delivered: result.adminNotified.length > 0,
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
