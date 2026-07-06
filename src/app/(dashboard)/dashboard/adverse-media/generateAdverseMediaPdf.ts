// src/app/(dashboard)/dashboard/adverse-media/generateAdverseMediaPdf.ts
import type { AdverseMediaResult } from '@/lib/adverse-media/types';

const PAGE_BOTTOM = 270;
const LEFT = 20;
const LINE_WIDTH = 170;

type ResultForPdf = AdverseMediaResult;

export async function generateAdverseMediaPdf(result: ResultForPdf): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 22;

  const addFooter = () => {
    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFontSize(8);
      doc.setTextColor(156, 163, 175);
      doc.text(
        'Automated screening result — for compliance review, not a final determination.',
        LEFT,
        290,
      );
      doc.text(`Page ${p} of ${pages}`, 190, 290, { align: 'right' });
    }
  };

  const addPageBreak = () => {
    doc.addPage();
    y = 22;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > PAGE_BOTTOM) {
      addPageBreak();
    }
  };

  // ── Header ──
  doc.setFontSize(18);
  doc.setTextColor(26, 35, 64);
  doc.text('Adverse Media Screening Report', LEFT, y); y += 8;

  doc.setFontSize(10);
  doc.setTextColor(107, 114, 128);
  doc.text(`Subject: ${result.query}`, LEFT, y); y += 6;
  doc.text(`Reference ID: ${result.referenceId}`, LEFT, y); y += 6;
  doc.text(`Generated: ${new Date(result.generatedAt).toLocaleString('en-IN')}`, LEFT, y); y += 10;

  // ── Summary ──
  doc.setFontSize(13);
  doc.setTextColor(26, 35, 64);
  doc.text('Summary', LEFT, y); y += 7;

  doc.setFontSize(10);
  doc.setTextColor(55, 65, 81);
  doc.text(`Total articles: ${result.articles.length}`, LEFT, y); y += 6;
  doc.text(`Overall risk: ${result.overallRisk.toUpperCase()}`, LEFT, y); y += 10;

  // ── Basis of screening ──
  doc.setFontSize(13);
  doc.setTextColor(26, 35, 64);
  doc.text('Basis of Screening', LEFT, y); y += 7;

  doc.setFontSize(9);
  doc.setTextColor(55, 65, 81);
  const basisText = doc.splitTextToSize(
    'Articles were surfaced via automated scanning of financial and regulatory news sources. ' +
    'Severity is an automated heuristic based on keyword matching and should be reviewed by a ' +
    'compliance analyst before any decision is made.',
    LINE_WIDTH,
  );
  doc.text(basisText, LEFT, y); y += basisText.length * 5 + 8;

  // ── Findings ──
  doc.setFontSize(13);
  doc.setTextColor(26, 35, 64);
  doc.text('Findings', LEFT, y); y += 8;

  result.articles.forEach((article, i) => {
    ensureSpace(20);
    doc.setFontSize(11);
    doc.setTextColor(26, 35, 64);
    const titleLines = doc.splitTextToSize(`${i + 1}. ${article.newsTitle}`, LINE_WIDTH);
    doc.text(titleLines, LEFT, y); y += titleLines.length * 5.5 + 1;

    ensureSpace(12);
    doc.setFontSize(9);
    doc.setTextColor(107, 114, 128);
    doc.text(
      `${article.sourceName} · ${article.newsDate} · ${article.country} · Severity: ${article.severity.toUpperCase()}`,
      LEFT,
      y,
    );
    y += 6;

    ensureSpace(10);
    doc.setFontSize(9);
    doc.setTextColor(55, 65, 81);
    const bodyLines = doc.splitTextToSize(article.newsContent, LINE_WIDTH);
    for (const line of bodyLines) {
      ensureSpace(5);
      doc.text(line, LEFT, y);
      y += 5;
    }

    ensureSpace(8);
    doc.setFontSize(8);
    doc.setTextColor(37, 99, 235);
    doc.textWithLink(`Source: ${article.sourceUrl}`, LEFT, y, { url: article.sourceUrl });
    y += 9;
  });

  addFooter();

  const safeName = result.query.replace(/\s+/g, '-').replace(/[^A-Za-z0-9_-]/g, '');
  doc.save(`Adverse-Media-Report-${safeName}.pdf`);
}
