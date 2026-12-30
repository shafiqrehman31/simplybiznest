import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';

const NAVY = '#0C1A38';
const COBALT = '#1F65ED';
const ICE = '#F8FAFC';
const HAIRLINE = '#E2E8F0';
const INK = '#1E293B';
const MUTED = '#475569';
const WHITE = '#FFFFFF';

export interface BookletPricing {
  zeroVisaPriceAed?: number;
  oneVisaPriceAed?: number;
  mainlandPriceAed?: number;
}

function registerFonts(doc: PDFKit.PDFDocument): { regular: string; bold: string; mono: string } {
  const dejavuReg = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
  const dejavuBold = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
  const jbBold = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf';

  let regular = 'Helvetica';
  let bold = 'Helvetica-Bold';
  let mono = 'Courier-Bold';

  if (fs.existsSync(dejavuReg)) {
    doc.registerFont('SBN-Regular', dejavuReg);
    regular = 'SBN-Regular';
  }
  if (fs.existsSync(dejavuBold)) {
    doc.registerFont('SBN-Bold', dejavuBold);
    bold = 'SBN-Bold';
  }
  if (fs.existsSync(jbBold)) {
    doc.registerFont('SBN-Mono', jbBold);
    mono = 'SBN-Mono';
  }

  return { regular, bold, mono };
}

function drawPageHeader(
  doc: PDFKit.PDFDocument,
  pageNum: number,
  totalPages: number,
  sectionLabel: string,
  logoPath: string | null,
  fonts: { regular: string; bold: string; mono: string }
) {
  doc.save();
  doc.rect(0, 0, doc.page.width, 54).fill(NAVY);
  doc.rect(0, 54, doc.page.width, 3).fill(COBALT);

  if (logoPath) {
    try {
      doc.roundedRect(36, 9, 112, 36, 4).fill(WHITE);
      doc.image(logoPath, 42, 12, { fit: [100, 30], align: 'center', valign: 'center' });
    } catch {
      doc
        .fillColor(WHITE)
        .font(fonts.bold)
        .fontSize(12)
        .text('SimplyBizNest', 40, 21, { lineBreak: false });
    }
  } else {
    doc
      .fillColor(WHITE)
      .font(fonts.bold)
      .fontSize(12)
      .text('SimplyBizNest', 40, 21, { lineBreak: false });
  }

  doc
    .fillColor('#CBD5E1')
    .font(fonts.regular)
    .fontSize(9)
    .text(sectionLabel.toUpperCase(), 164, 22, { width: 290, lineBreak: false });

  doc
    .fillColor(WHITE)
    .font(fonts.bold)
    .fontSize(9)
    .text(`PAGE ${pageNum} OF ${totalPages}`, doc.page.width - 125, 22, {
      width: 85,
      align: 'right',
      lineBreak: false,
    });

  doc.restore();
}

function drawPageFooter(
  doc: PDFKit.PDFDocument,
  fonts: { regular: string; bold: string; mono: string }
) {
  const y = doc.page.height - 34;
  doc.save();
  doc
    .moveTo(40, y - 8)
    .lineTo(doc.page.width - 40, y - 8)
    .lineWidth(0.75)
    .strokeColor(HAIRLINE)
    .stroke();
  doc
    .fillColor(MUTED)
    .font(fonts.regular)
    .fontSize(8.25)
    .text('SimplyBizNest  |  Business Consultancy in Dubai (Advice Only)', 40, y, {
      width: 320,
      lineBreak: false,
    });
  doc
    .fillColor(COBALT)
    .font(fonts.bold)
    .fontSize(8.25)
    .text('info@simplybiznest.com  |  simplybiznest.com', 280, y, {
      width: doc.page.width - 320,
      align: 'right',
      lineBreak: false,
    });
  doc.restore();
}

function drawSectionHeading(
  doc: PDFKit.PDFDocument,
  kicker: string,
  title: string,
  y: number,
  fonts: { regular: string; bold: string; mono: string }
): number {
  doc.fillColor(COBALT).font(fonts.bold).fontSize(9).text(kicker.toUpperCase(), 40, y);
  doc
    .fillColor(NAVY)
    .font(fonts.bold)
    .fontSize(19)
    .text(title, 40, y + 14, { width: doc.page.width - 80 });
  const nextY = doc.y + 8;
  doc.moveTo(40, nextY).lineTo(120, nextY).lineWidth(2.5).strokeColor(COBALT).stroke();
  return nextY + 14;
}

function drawComparisonTable(
  doc: PDFKit.PDFDocument,
  startY: number,
  headers: [string, string, string],
  rows: [string, string, string][],
  fonts: { regular: string; bold: string; mono: string }
): number {
  const colWidths = [135, 190, 190];
  const x0 = 40;
  let y = startY;

  doc.rect(x0, y, 515, 28).fill(NAVY);
  doc.fillColor(WHITE).font(fonts.bold).fontSize(9);
  doc.text(headers[0], x0 + 10, y + 9, { width: colWidths[0] - 12, lineBreak: false });
  doc.text(headers[1], x0 + colWidths[0] + 6, y + 9, { width: colWidths[1] - 12, lineBreak: false });
  doc.text(headers[2], x0 + colWidths[0] + colWidths[1] + 6, y + 9, {
    width: colWidths[2] - 14,
    lineBreak: false,
  });
  y += 28;

  rows.forEach((row, idx) => {
    const rowHeight = 38;
    const bg = idx % 2 === 0 ? WHITE : ICE;
    doc.rect(x0, y, 515, rowHeight).fill(bg);
    doc.rect(x0, y, 515, rowHeight).lineWidth(0.5).strokeColor(HAIRLINE).stroke();
    doc
      .fillColor(INK)
      .font(fonts.bold)
      .fontSize(8.75)
      .text(row[0], x0 + 10, y + 10, { width: colWidths[0] - 14 });
    doc
      .fillColor(MUTED)
      .font(fonts.regular)
      .fontSize(8.5)
      .text(row[1], x0 + colWidths[0] + 6, y + 10, { width: colWidths[1] - 14 });
    doc
      .fillColor(MUTED)
      .font(fonts.regular)
      .fontSize(8.5)
      .text(row[2], x0 + colWidths[0] + colWidths[1] + 6, y + 10, {
        width: colWidths[2] - 14,
      });
    y += rowHeight;
  });

  return y + 16;
}

function drawBulletList(
  doc: PDFKit.PDFDocument,
  items: { title: string; body: string }[],
  startY: number,
  fonts: { regular: string; bold: string; mono: string }
): number {
  let y = startY;
  for (const item of items) {
    doc.save();
    doc.roundedRect(40, y + 2, 14, 14, 3).fill(COBALT);
    doc
      .fillColor(WHITE)
      .font(fonts.bold)
      .fontSize(8.5)
      .text('•', 44.5, y + 3.5, { lineBreak: false });
    doc.restore();

    doc.fillColor(NAVY).font(fonts.bold).fontSize(10.5).text(item.title, 64, y, {
      width: doc.page.width - 104,
    });
    doc.fillColor(MUTED).font(fonts.regular).fontSize(9.5).text(item.body, 64, doc.y + 3, {
      width: doc.page.width - 104,
      lineGap: 2.5,
    });
    y = doc.y + 12;
    doc
      .moveTo(64, y - 5)
      .lineTo(doc.page.width - 40, y - 5)
      .lineWidth(0.5)
      .strokeColor(HAIRLINE)
      .stroke();
  }
  return y + 8;
}

/**
 * Generates the Free UAE Business Starter Guide PDF (no prices or fee tables).
 * Kept under the existing export name for backwards compatibility with server imports.
 */
export function generateProposalBookletPdf(_pricing: BookletPricing = {}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const logoCandidate = path.resolve(
      process.cwd(),
      'public/assets/aistudio/Simply-Biz-Nest-Logo_466db8b5.png'
    );
    const iconCandidate = path.resolve(
      process.cwd(),
      'public/assets/aistudio/Logo-Icon__1__9b30d666.png'
    );
    const logoPath = fs.existsSync(logoCandidate) ? logoCandidate : null;
    const iconPath = fs.existsSync(iconCandidate) ? iconCandidate : null;
    const totalPages = 5;

    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 40, bottom: 20, left: 40, right: 40 },
      autoFirstPage: true,
      info: {
        Title: 'Free UAE Business Starter Guide | SimplyBizNest',
        Author: 'SimplyBizNest',
        Subject: 'Free Zone vs Mainland, corporate tax and bank document basics in plain English',
      },
    });

    const fonts = registerFonts(doc);
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // PAGE 1: COVER
    doc.rect(0, 0, doc.page.width, doc.page.height).fill(NAVY);
    doc.rect(0, 0, 14, doc.page.height).fill(COBALT);

    doc.roundedRect(48, 54, 220, 82, 8).fill(WHITE);
    if (logoPath) {
      try {
        doc.image(logoPath, 56, 60, { fit: [204, 70], align: 'center', valign: 'center' });
      } catch {
        doc
          .fillColor(NAVY)
          .font(fonts.bold)
          .fontSize(18)
          .text('SimplyBizNest', 64, 86, { lineBreak: false });
      }
    } else {
      doc
        .fillColor(NAVY)
        .font(fonts.bold)
        .fontSize(18)
        .text('SimplyBizNest', 64, 86, { lineBreak: false });
    }

    doc
      .fillColor('#93C5FD')
      .font(fonts.bold)
      .fontSize(11)
      .text('FREE STARTER GUIDE  ·  PLAIN-ENGLISH BRIEFING', 48, 194, { lineBreak: false });

    doc
      .fillColor(WHITE)
      .font(fonts.bold)
      .fontSize(31)
      .text('Free UAE Business\nStarter Guide', 48, 222, { width: 480, lineGap: 5 });

    doc
      .fillColor('#CBD5E1')
      .font(fonts.regular)
      .fontSize(12)
      .text(
        'Free Zone vs Mainland, corporate tax and bank documents — explained simply on a few clear pages so you can plan your next step before you commit.',
        48,
        322,
        { width: 465, lineGap: 4 }
      );

    const topics = [
      { num: '01', label: 'Free Zone vs Mainland' },
      { num: '02', label: 'Corporate Tax & VAT Basics' },
      { num: '03', label: 'Bank Documents Checklist' },
    ];
    topics.forEach((item, idx) => {
      const bx = 48 + idx * 168;
      doc.roundedRect(bx, 444, 156, 72, 6).fill('#132D6B');
      doc.roundedRect(bx, 444, 156, 72, 6).lineWidth(1).strokeColor(COBALT).stroke();
      doc
        .fillColor('#93C5FD')
        .font(fonts.mono)
        .fontSize(11)
        .text(item.num, bx + 14, 460, { lineBreak: false });
      doc
        .fillColor(WHITE)
        .font(fonts.bold)
        .fontSize(10.5)
        .text(item.label, bx + 14, 480, { width: 128 });
    });

    doc.roundedRect(48, 676, 500, 102, 6).fill('#08173A');
    doc.roundedRect(48, 676, 500, 102, 6).lineWidth(0.75).strokeColor(COBALT).stroke();
    if (iconPath) {
      try {
        doc.image(iconPath, 66, 704, { fit: [44, 44] });
      } catch {
        // ignore missing icon
      }
    }
    doc
      .fillColor('#93C5FD')
      .font(fonts.bold)
      .fontSize(8.5)
      .text('SIMPLYBIZNEST  ·  BUSINESS CONSULTANCY IN DUBAI', 126, 696, { lineBreak: false });
    doc
      .fillColor(WHITE)
      .font(fonts.bold)
      .fontSize(12.5)
      .text('info@simplybiznest.com  ·  +971 52 732 9994', 126, 716, { lineBreak: false });
    doc
      .fillColor('#CBD5E1')
      .font(fonts.regular)
      .fontSize(8.5)
      .text(
        'SimplyBizNest is a private business consultancy. We are not a government office and do not issue licences, visas or official documents.',
        126,
        740,
        { width: 398, lineGap: 2 }
      );

    // PAGE 2: FREE ZONE VS MAINLAND
    doc.addPage();
    drawPageHeader(doc, 2, totalPages, 'Free Zone vs Mainland', logoPath, fonts);
    let y = drawSectionHeading(
      doc,
      'Section 01',
      'Free Zone or Mainland? The Simple Comparison',
      76,
      fonts
    );

    doc
      .fillColor(MUTED)
      .font(fonts.regular)
      .fontSize(10)
      .text(
        'It mostly comes down to one question: where will your customers be? If you plan to sell across the UAE, Mainland usually makes sense. If you work with clients abroad or other businesses, a Free Zone is often simpler.',
        40,
        y,
        { width: 515, lineGap: 3 }
      );
    y = doc.y + 18;

    y = drawComparisonTable(
      doc,
      y,
      ['Factor', 'Dubai Mainland', 'Free Zone'],
      [
        ['Ownership', '100% for most activities', '100% for all activities'],
        [
          'Selling inside the UAE',
          'Anywhere in the UAE, including government tenders',
          'Mostly B2B and international; local sales usually through a distributor',
        ],
        ['Office', 'Physical office or virtual Ejari', 'Flexi-desk options'],
        [
          'Corporate tax*',
          '0% up to AED 375,000 profit, 9% above',
          '0% on qualifying income, 9% on other income',
        ],
      ],
      fonts
    );

    doc
      .fillColor(MUTED)
      .font(fonts.regular)
      .fontSize(8.25)
      .text(
        '*Tax figures are general information and should be confirmed with a qualified tax advisor for your specific business.',
        40,
        y - 6,
        { width: 515 }
      );
    y = doc.y + 20;

    drawBulletList(
      doc,
      [
        {
          title: '1. Where will most of your customers be?',
          body: 'Focus on whether your buyers are local UAE consumers, government organisations, other UAE companies, or overseas clients.',
        },
        {
          title: '2. Do you need a shop, warehouse or real office?',
          body: 'Physical retail or storage usually points to Mainland. Remote founders and consultants often prefer simpler workspace arrangements.',
        },
        {
          title: '3. Which business activities will you need?',
          body: 'Different Free Zones and authorities suit different activities — including Meydan, IFZA, RAKEZ, SHAMS and DMCC.',
        },
        {
          title: '4. How many people will you hire in the first two years?',
          body: 'Thinking ahead about team size keeps your structure practical as you grow.',
        },
      ],
      y,
      fonts
    );
    drawPageFooter(doc, fonts);

    // PAGE 3: CORPORATE TAX & VAT
    doc.addPage();
    drawPageHeader(doc, 3, totalPages, 'Tax Basics', logoPath, fonts);
    y = drawSectionHeading(
      doc,
      'Section 02',
      'UAE Corporate Tax and VAT, in Plain Words',
      76,
      fonts
    );

    doc
      .fillColor(MUTED)
      .font(fonts.regular)
      .fontSize(10)
      .text(
        'Tax in the UAE is simpler than most founders expect, but there are a few rules every new business should understand early.',
        40,
        y,
        { width: 515, lineGap: 3 }
      );
    y = doc.y + 18;

    doc.fillColor(NAVY).font(fonts.bold).fontSize(13).text('Corporate Tax Basics', 40, y);
    y = doc.y + 10;
    y = drawBulletList(
      doc,
      [
        {
          title: 'Standard Profit Threshold',
          body: 'Profit up to AED 375,000 is taxed at 0%, and profit above that at 9%.',
        },
        {
          title: 'Free Zone Qualifying Income',
          body: 'Free zone companies can keep 0% on qualifying income if they meet the rules; other income is taxed at 9%.',
        },
        {
          title: 'Keep Clean Records From Day One',
          body: 'Save every invoice, receipt, contract and bank statement from month one. Good records save problems later.',
        },
      ],
      y,
      fonts
    );

    doc.fillColor(NAVY).font(fonts.bold).fontSize(13).text('VAT Basics', 40, y + 6);
    y = doc.y + 10;
    y = drawBulletList(
      doc,
      [
        {
          title: 'When Turnover Reaches the Threshold',
          body: 'Know what to watch for as your sales grow so VAT obligations never catch you by surprise.',
        },
        {
          title: 'How VAT Changes Your Prices and Invoices',
          body: 'Plan how pricing, quotes and invoice wording work if VAT applies to your sales.',
        },
        {
          title: 'What to Keep Ready for Returns',
          body: 'Keep tidy sales records, supplier invoices and proof of business expenses each quarter.',
        },
      ],
      y,
      fonts
    );

    doc.roundedRect(40, y + 6, 515, 58, 6).fill(ICE);
    doc.roundedRect(40, y + 6, 515, 58, 6).lineWidth(0.75).strokeColor(HAIRLINE).stroke();
    doc
      .fillColor(INK)
      .font(fonts.regular)
      .fontSize(9)
      .text(
        'Note: This starter guide explains tax concepts in plain English for planning only. Tax figures and requirements should always be confirmed with a qualified tax advisor for your specific business.',
        56,
        y + 20,
        { width: 483, lineGap: 2.5 }
      );
    drawPageFooter(doc, fonts);

    // PAGE 4: BANK DOCUMENTS CHECKLIST
    doc.addPage();
    drawPageHeader(doc, 4, totalPages, 'Banking Guidance', logoPath, fonts);
    y = drawSectionHeading(
      doc,
      'Section 03',
      'What UAE Banks Usually Ask For',
      76,
      fonts
    );

    doc
      .fillColor(MUTED)
      .font(fonts.regular)
      .fontSize(10)
      .text(
        'The right business bank account depends on what you do, how much you turn over and where your clients are. Founders often compare digital options such as Wio Business and Mashreq NeoBiz alongside traditional banking such as RAKBANK. Requirements, timelines and minimum balances vary by bank.',
        40,
        y,
        { width: 515, lineGap: 3 }
      );
    y = doc.y + 18;

    y = drawBulletList(
      doc,
      [
        {
          title: 'Valid passport',
          body: 'Clear, current passport copy for each owner or shareholder.',
        },
        {
          title: 'Company documents',
          body: 'Your company papers matching the activity you describe to the bank.',
        },
        {
          title: 'Proof of address',
          body: 'A recent utility bill, tenancy document or official address record.',
        },
        {
          title: 'Recent personal bank statements',
          body: 'Helps the bank understand your background and normal financial activity.',
        },
        {
          title: 'A short note on your business and where your clients are',
          body: 'Explain in plain English what you sell, which countries you work with, and how customers pay you.',
        },
      ],
      y,
      fonts
    );

    doc.roundedRect(40, y + 6, 515, 76, 6).fill(ICE);
    doc.roundedRect(40, y + 6, 515, 76, 6).lineWidth(0.75).strokeColor(COBALT).stroke();
    doc
      .fillColor(NAVY)
      .font(fonts.bold)
      .fontSize(10)
      .text('Important Banking Notice', 56, y + 20, { lineBreak: false });
    doc
      .fillColor(MUTED)
      .font(fonts.regular)
      .fontSize(9.5)
      .text(
        'Final account approval always rests with the bank, under its own checks. SimplyBizNest gives guidance and helps you prepare; it does not guarantee approval.',
        56,
        y + 38,
        { width: 483, lineGap: 2.5 }
      );
    drawPageFooter(doc, fonts);

    // PAGE 5: NEXT STEPS & DISCLAIMER
    doc.addPage();
    drawPageHeader(doc, 5, totalPages, 'Next Steps', logoPath, fonts);
    y = drawSectionHeading(
      doc,
      'Section 04',
      'Three Simple Steps to Plan With Confidence',
      76,
      fonts
    );

    y = drawBulletList(
      doc,
      [
        {
          title: 'Step 01 — Tell us about your idea',
          body: 'Book a free 30-minute call or send us a WhatsApp message with your plans.',
        },
        {
          title: 'Step 02 — Get clear answers',
          body: 'We walk through structure, licence type, costs to plan for, tax basics and banking documents in plain English.',
        },
        {
          title: 'Step 03 — Receive your plan',
          body: 'Leave with a short written summary of your options and practical next steps.',
        },
      ],
      y,
      fonts
    );

    const boxY = Math.min(y + 18, 520);
    doc.roundedRect(40, boxY, 515, 134, 8).fill(NAVY);
    doc.rect(40, boxY, 515, 4).fill(COBALT);
    doc
      .fillColor('#93C5FD')
      .font(fonts.bold)
      .fontSize(9.5)
      .text('FREE 30-MINUTE CONSULTATION', 62, boxY + 24, { lineBreak: false });
    doc
      .fillColor(WHITE)
      .font(fonts.bold)
      .fontSize(17)
      .text('Have Questions About Starting in the UAE?', 62, boxY + 44, {
        lineBreak: false,
      });
    doc
      .fillColor('#CBD5E1')
      .font(fonts.regular)
      .fontSize(10.5)
      .text('Email: info@simplybiznest.com  |  WhatsApp: +971 52 732 9994', 62, boxY + 78, {
        lineBreak: false,
      });
    doc
      .fillColor('#93C5FD')
      .font(fonts.bold)
      .fontSize(10)
      .text('Regal Tower, 14th Floor, 1501, Al Mustaqbal Street, Business Bay, Dubai', 62, boxY + 100, {
        lineBreak: false,
      });

    doc
      .fillColor(MUTED)
      .font(fonts.regular)
      .fontSize(8.5)
      .text(
        'Simply Biz Nest is a Trading Style of ATMOSAN LIMITED Company Number-12690000.\nSimplyBizNest is a private business consultancy. We are not a government office and do not issue licences, visas or official documents.',
        40,
        boxY + 154,
        { width: 515, lineGap: 3 }
      );

    drawPageFooter(doc, fonts);
    doc.end();
  });
}
